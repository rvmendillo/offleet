import java.util.*;

public class T09Custom {
    public static void main(String[] args) {
        System.out.println("start");
        throw new IllegalStateException("custom message " + 42);
    }
}
